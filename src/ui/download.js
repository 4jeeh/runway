import { exportSimulation } from '../core/exporter.js';

export function download(result) {
  const text = exportSimulation(result);
  const file = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'runway-' + result.current.currency.toLowerCase() + '.txt';
  link.click();
  URL.revokeObjectURL(url);
}
