'use strict';

// This scanner never inserts parsed markup in the page and never follows URLs.
const SvgCheck = (() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const XLINK = 'http://www.w3.org/1999/xlink';
  const HAS_ARABIC = /\p{Script_Extensions=Arabic}/u;
  const IS_LETTER = /\p{Letter}/u;

  const preview = (value, size = 96) => {
    // Render diagnostics as text, stripping invisible controls from excerpts.
    const clean = value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ').trim();
    return clean.length > size ? clean.slice(0, size) + '…' : clean;
  };

  function scan(source) {
    // A plain legacy Illustrator DOCTYPE is fine. Custom entities are outside scope.
    if (/<!ENTITY\s/i.test(source)) throw new Error('entity');
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    const root = doc.documentElement;
    if (doc.getElementsByTagNameNS('*', 'parsererror').length)
      throw new Error('xml');
    if (root?.localName !== 'svg' || ![SVG, null].includes(root.namespaceURI))
      throw new Error('not-svg');

    let arabicText = 0, otherText = 0, linkedImages = 0, embeddedImages = 0;
    let missingImages = 0, fragmentImages = 0;
    const findings = [];
    const add = (kind, element, detail = '', fontHint = '') => {
      if (findings.length < 80) findings.push({ kind, element: element.localName,
        id: preview(element.getAttribute('id') || ''), detail, fontHint });
    };
    const walker = doc.createTreeWalker(root, 1); // SHOW_ELEMENT
    do {
      const el = walker.currentNode;
      if (el.namespaceURI !== root.namespaceURI) continue;
      if (el.localName === 'text') {
        const value = el.textContent;
        if (!value.trim()) continue;
        let arabic = false;
        for (const char of value) {
          if (HAS_ARABIC.test(char) && IS_LETTER.test(char)) { arabic = true; break; }
        }
        if (arabic) arabicText++;
        else otherText++;
        add(arabic ? 'arabic-text' : 'live-text', el, preview(value), preview(el.getAttribute('font-family') || ''));
      } else if (el.localName === 'image' || el.localName === 'feImage') {
        const href = (el.getAttribute('href') ?? el.getAttributeNS(XLINK, 'href') ?? '').trim();
        if (!href) {
          missingImages++;
          add('missing-image', el);
        } else if (/^data:image\/[^,]+,.+/is.test(href)) {
          embeddedImages++;
        } else if (href.startsWith('#') && href.length > 1) {
          fragmentImages++;
        } else {
          linkedImages++;
          // Avoid echoing embedded data passed in an unexpected MIME type.
          add('linked-image', el, /^data:/i.test(href) ? 'data: …' : preview(href));
        }
      }
    } while (walker.nextNode());

    return { arabicText, otherText, linkedImages, embeddedImages, missingImages,
      fragmentImages, warnings: arabicText + otherText + linkedImages + missingImages, findings };
  }

  function decode(buffer) {
    const bytes = new Uint8Array(buffer);
    const encoding = bytes[0] === 0xFF && bytes[1] === 0xFE ? 'utf-16le' :
      bytes[0] === 0xFE && bytes[1] === 0xFF ? 'utf-16be' : 'utf-8';
    return new TextDecoder(encoding, {fatal: true}).decode(bytes);
  }

  return Object.freeze({scan, decode});
})();
