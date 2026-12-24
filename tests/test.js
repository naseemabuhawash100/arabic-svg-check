'use strict';
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${body}</svg>`;
function equal(actual, expected) {
  if (actual !== expected) throw new Error(`expected ${expected}, got ${actual}`);
}
function rejects(source, reason) {
  let error;
  try { SvgCheck.scan(source); } catch (e) { error = e.message; }
  equal(error, reason);
}
const checks = [
  ['Before demo: Arabic text and linked PNG', () => {
    const r = SvgCheck.scan(Demo.before); equal(r.arabicText, 1); equal(r.linkedImages, 1);
    equal(r.warnings, 2); equal(r.findings.find(f => f.kind === 'arabic-text').fontHint, 'Noto Sans Arabic');
  }],
  ['After demo: outlines and embedded PNG', () => {
    const r = SvgCheck.scan(Demo.after); equal(r.embeddedImages, 1); equal(r.warnings, 0);
  }],
  ['Arabic tspan and Latin text are detected separately', () => {
    const r = SvgCheck.scan(svg('<text><tspan>عربي</tspan></text><text>English</text><text> </text>'));
    equal(r.arabicText, 1); equal(r.otherText, 1);
  }],
  ['Legacy XLink and filter image', () => {
    const r = SvgCheck.scan(svg('<filter><feImage xlink:href="https://example.invalid/a.png"/></filter>'));
    equal(r.linkedImages, 1);
  }],
  ['Modern href takes priority over xlink:href', () => {
    const r = SvgCheck.scan(svg('<image xlink:href="legacy.png" href="data:image/png;base64,AA=="/>'));
    equal(r.linkedImages, 0); equal(r.embeddedImages, 1);
  }],
  ['Local image fragment and missing href', () => {
    const r = SvgCheck.scan(svg('<image href="#shape"/><image/><image href=" "/>'));
    equal(r.fragmentImages, 1); equal(r.missingImages, 2);
  }],
  ['Non-image data links are not counted as embedded images', () => {
    const r = SvgCheck.scan(svg('<image href="data:text/html;base64,AA=="/>'));
    equal(r.embeddedImages, 0); equal(r.linkedImages, 1);
  }],
  ['Prefixed SVG elements are recognized', () => {
    const r = SvgCheck.scan('<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:text>سلام</s:text></s:svg>');
    equal(r.arabicText, 1);
  }],
  ['Whitespace-only text and SVG title are not counted', () => {
    equal(SvgCheck.scan(svg('<title>سلام</title><text> </text>')).warnings, 0);
  }],
  ['Output is capped without losing the total', () => {
    const r = SvgCheck.scan(svg('<image href="x.png"/>'.repeat(100)));
    equal(r.warnings, 100); equal(r.findings.length, 80);
  }],
  ['Malformed XML is rejected', () => rejects('<svg><image></svg>', 'xml')],
  ['Well-formed non-SVG documents are rejected', () => rejects('<html/>', 'not-svg')],
  ['Custom entity declarations are rejected', () => rejects('<!DOCTYPE svg [<!ENTITY a "A">]><svg/>', 'entity')],
  ['A legacy external DOCTYPE can be read without resolving it', () => {
    equal(SvgCheck.scan('<!DOCTYPE svg SYSTEM "https://example.invalid/svg.dtd">'+svg('')).warnings, 0);
  }],
  ['UTF-8 and UTF-16 BOM decoding', () => {
    equal(SvgCheck.decode(new TextEncoder().encode('سلام')), 'سلام');
    equal(SvgCheck.decode(Uint8Array.of(0xff,0xfe,0x41,0x00)), 'A');
  }],
];
let passed = 0;
for (const [name, action] of checks) {
  const li = document.createElement('li');
  try { action(); passed++; li.textContent = 'PASS: ' + name; }
  catch (error) { li.textContent = 'FAIL: ' + name + ': ' + error.message; }
  document.getElementById('tests').append(li);
}
document.getElementById('summary').textContent = `${passed}/${checks.length} passed`;
