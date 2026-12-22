/** Client-side file download helpers (no backend involved). */

export const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadText = (
  content,
  fileName,
  mimeType = 'text/plain;charset=utf-8;'
) => {
  downloadBlob(new Blob([content], { type: mimeType }), fileName);
};

export const downloadCsv = (content, fileName) =>
  downloadText(content, fileName, 'text/csv;charset=utf-8;');
