import { exportSimulation } from './core/exporter.js';
import { createPlan, simulate } from './core/simulator.js';
import { SIMULATION_SCENARIOS } from './core/scenarios.js';

const [id, income = '0', cut = '0'] = process.argv.slice(2);
try {
  for (const key of id ? [id] : Object.keys(SIMULATION_SCENARIOS)) {
    const plan = { ...createPlan(key), incomeChange: Number(income), cut: Number(cut) };
    process.stdout.write(exportSimulation(simulate(plan)) + '\n\n');
  }
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
