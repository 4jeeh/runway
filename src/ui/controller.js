import { SIMULATION_SCENARIOS } from '../core/scenarios.js';
import { createPlan, changeCurrency, changeExpense, simulate, updateAmount } from '../core/simulator.js';
import { byId, inputValue, setupView } from './ledgerView.js';
import { parseInput } from './input.js';
import { download } from './download.js';

export function start() {
  let plan = { ...createPlan(), cut: 10 };
  let result = simulate(plan);
  const history = [];
  const render = setupView();
  const undo = byId('undo-btn');
  const editor = byId('editor');
  const preset = byId('scenario-select');
  let previous = null;
  let editIndex = null;
  let editingTargets = false;
  let originalValue = '';
  preset.add(new Option('Mulai dari nol', 'EMPTY'));
  for (const example of Object.values(SIMULATION_SCENARIOS)) {
    const option = new Option(example.name, example.id);
    option.dataset.name = example.name;
    preset.add(option);
  }

  function commit(next, { remember = true, field } = {}) {
    let computed;
    try {
      computed = simulate(next);
    } catch (error) {
      if (field || editor.open) throw error;
      byId('notice').textContent = error.message;
      render(plan, result);
      return;
    }
    if (remember && (!field || previous !== field)) {
      history.push(plan);
      if (history.length > 50) history.shift();
    }
    previous = field;
    plan = next;
    result = computed;
    byId('notice').textContent = '';
    undo.disabled = !history.length;
    render(plan, result);
  }

  const monetary = [['income', 'monthlyIncome'], ['reserve', 'cashReserve']];
  function validate(key, message = '') {
    const input = byId('input-' + key);
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    byId('error-' + key).textContent = message;
    byId('export-txt-btn').disabled = Boolean(document.querySelector('[aria-invalid]'));
  }

  function restoreInputs() {
    for (const [key] of monetary) validate(key);
  }

  for (const [key, prop] of monetary) {
    const input = byId('input-' + key);
    input.onfocus = () => {
      if (!input.hasAttribute('aria-invalid')) {
        input.value = String(result.current[prop]).replace('.', plan.currency === 'USD' ? '.' : ',');
        input.select();
      }
    };
    input.oninput = () => {
      try {
        const amount = parseInput(input.value, plan.currency);
        commit(updateAmount(plan, prop, amount), { field: input });
        validate(key);
      } catch (error) {
        validate(key, error.message + ' Hasil masih memakai nilai terakhir yang valid.');
      }
    };
    input.onblur = () => {
      previous = null;
      if (!input.hasAttribute('aria-invalid')) input.value = inputValue(result.current[prop], plan.currency);
    };
    input.onkeydown = e => {
      if (e.key === 'Escape') { validate(key); input.blur(); }
      if (e.key === 'Enter' && !input.hasAttribute('aria-invalid')) input.blur();
    };
  }
  undo.onclick = () => {
    restoreInputs();
    if (history.length) commit(history.pop(), { remember: false });
  };
  preset.onchange = () => {
    restoreInputs();
    commit(createPlan(preset.value, plan.currency));
  };
  byId('reset-data').onclick = () => {
    restoreInputs();
    commit(createPlan(plan.id, plan.currency));
  };
  byId('currency-select').onchange = e => {
    restoreInputs();
    commit(changeCurrency(plan, e.target.value));
  };
  byId('months').onchange = e => commit({ ...plan, months: Number(e.target.value) });
  byId('export-txt-btn').onclick = () => download(result);
  byId('reset-sim').onclick = () => commit({ ...plan, incomeChange: 0, cut: 0 });
  byId('stop-income').onchange = e => commit({ ...plan, incomeChange: e.target.checked ? -100 : 0 });
  for (const [id, key] of [['income-change', 'incomeChange'], ['cut', 'cut']]) {
    const slider = byId(id);
    slider.oninput = () => commit({ ...plan, [key]: slider.valueAsNumber }, { field: slider });
    slider.onchange = () => { previous = null; };
  }

  const tabs = document.querySelectorAll('[data-view]');
  function selectSection(view) {
    for (const button of tabs) {
      const selected = button.dataset.view === view;
      button.setAttribute('aria-pressed', selected);
      byId(button.dataset.view).hidden = !selected;
    }
    render(plan, result);
  }
  for (const button of tabs) button.onclick = () => selectSection(button.dataset.view);
  byId('expense-jump').onclick = () => {
    selectSection('expenses');
    tabs[0].focus({ preventScroll: true });
    byId('detail').scrollIntoView();
  };

  function openEditor(targets, index = null) {
    editingTargets = targets;
    editIndex = index;
    byId('form-error').textContent = '';
    for (const [id, active] of [['category-fields', !targets], ['target-fields', targets]]) {
      byId(id).hidden = !active;
      byId(id).disabled = !active;
    }
    if (targets) {
      byId('dialog-title').textContent = 'Acuan anggaran';
      for (const [key, value] of Object.entries(plan.targets)) byId(key.toLowerCase()).value = value;
    } else {
      const item = result.current.expenses.find(e => e.sourceIndex === index);
      byId('dialog-title').textContent = item ? 'Ubah pengeluaran' : 'Tambah pengeluaran';
      byId('expense-category').value = item?.category ?? '';
      byId('expense-bucket').value = item?.bucket ?? 'NEEDS';
      originalValue = item ? inputValue(item.amount, plan.currency) : '';
      byId('expense-amount').value = originalValue;
    }
    editor.showModal();
    byId(targets ? 'needs' : 'expense-category').focus();
  }

  byId('edit-targets').onclick = () => openEditor(true);
  byId('add').onclick = () => openEditor(false);
  editor.querySelectorAll('.cancel').forEach(button => button.onclick = () => editor.close());
  byId('items').onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.edit !== undefined) openEditor(false, Number(button.dataset.edit));
    else {
      const row = [...byId('items').children].indexOf(button.closest('li'));
      commit(changeExpense(plan, Number(button.dataset.trash), null));
      const deletes = document.querySelectorAll('[data-trash]');
      (deletes[row] ?? deletes[row - 1] ?? byId('add')).focus();
    }
  };
  byId('edit-form').onsubmit = e => {
    e.preventDefault();
    try {
      if (editingTargets) {
        const targets = Object.fromEntries(Object.keys(plan.targets).map(
          key => [key, byId(key.toLowerCase()).valueAsNumber]
        ));
        commit({ ...plan, modified: true, targets });
      } else {
        const raw = byId('expense-amount').value;
        const keepAmount = editIndex !== null && raw === originalValue;
        const item = {
          category: byId('expense-category').value.trim().replace(/\s+/g, ' '),
          amount: keepAmount ? plan.expenses[editIndex].amount : parseInput(raw, plan.currency),
          currency: keepAmount ? plan.expenses[editIndex].currency : plan.currency,
          bucket: byId('expense-bucket').value,
        };
        commit(changeExpense(plan, editIndex, item));
      }
      editor.close();
      if (!editingTargets && editIndex !== null) document.querySelector('[data-edit="' + editIndex + '"]').focus();
    } catch (error) {
      byId('form-error').textContent = error.message;
    }
  };
  render(plan, result);
}
