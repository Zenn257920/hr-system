export type Sheet = (string | number | null | undefined)[][];
function safe(value: Sheet[number][number]) {
  const text = String(value ?? '');
  return typeof value === 'string' && /^[\s\uFEFF]*[=+@\-＝＋－＠]|^[\t\r\n]/u.test(text)
    ? "'" + text
    : text;
}
export function csv(rows: Sheet) {
  return rows
    .map((row) => row.map((v) => '"' + safe(v).replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
}
export function download(name: string, rows: Sheet, excel = false) {
  const xml = (v: string) =>
    v
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const body = excel
    ? '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table>' +
      rows
        .map(
          (row) =>
            '<Row>' +
            row
              .map(
                (v) =>
                  '<Cell><Data ss:Type="' +
                  (typeof v === 'number' ? 'Number' : 'String') +
                  '">' +
                  xml(safe(v)) +
                  '</Data></Cell>',
              )
              .join('') +
            '</Row>',
        )
        .join('') +
      '</Table></Worksheet></Workbook>'
    : '\uFEFF' + csv(rows);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([body], { type: excel ? 'application/vnd.ms-excel' : 'text/csv;charset=utf-8' }),
  );
  a.download = name + (excel ? '.xml' : '.csv');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
