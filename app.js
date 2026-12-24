'use strict';
const byId = id => document.getElementById(id);
const arabicNumber = new Intl.NumberFormat('ar');
const findingsCopy = {
  'arabic-text': ['نص عربي لسه قابل للتحرير', 'ممكن يتبدّل الخط إذا مش موجود عند المستلم. حوّل النص لمسارات في نسخة التسليم إذا ما بدّه يعدّله.'],
  'live-text': ['نص لسه قابل للتحرير', 'تأكّد إن الخط موجود عند المستلم، أو حوّل النص لمسارات في نسخة التسليم.'],
  'linked-image': ['صورة مرتبطة من خارج الملف', 'ضمّن الصورة جوّا الملف بدل ما تعتمد على رابطها.'],
  'missing-image': ['عنصر صورة بدون رابط', 'تأكّد إن الصورة الصحيحة مضمّنة في الملف.'],
};
const buttons = ['before','after'];
let revision = 0;

function begin(name, demo) {
  byId('name').textContent = name;
  byId('error').hidden = true;
  byId('details').hidden = true;
  byId('status').className = 'status';
  byId('status').textContent = 'جاري الفحص';
  for (const button of buttons) byId(button).setAttribute('aria-pressed', String(button === demo));
}

function report(source) {
  const r = SvgCheck.scan(source);
  byId('status').textContent = r.warnings ? `${arabicNumber.format(r.warnings)} للتدقيق` : 'ما ظهر تنبيه';
  byId('status').classList.toggle('warn', r.warnings > 0);
  for (const [id, count] of [['arabic', r.arabicText], ['linked', r.linkedImages], ['embedded', r.embeddedImages]])
    byId(id).textContent = arabicNumber.format(count);
  const items = r.findings.map(f => {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    const detail = document.createElement('bdi');
    const suggestion = document.createElement('p');
    const [label, fix] = findingsCopy[f.kind];
    title.textContent = label;
    detail.textContent = [f.id && '#' + f.id, f.detail, f.fontHint].filter(Boolean).join(' · ');
    suggestion.textContent = fix;
    li.append(title);
    if (detail.textContent) li.append(document.createElement('br'), detail);
    li.append(suggestion);
    return li;
  });
  byId('findings').replaceChildren(...items);
  byId('note').textContent = !r.warnings ? 'ما لقينا نص مباشر قابل للتحرير ولا صورة مرتبطة ضمن الفحوصات الحالية.'
    : r.warnings > items.length ? `المعروض أول ${arabicNumber.format(items.length)} تنبيه.` : '';
  byId('details').hidden = false;
}

function fail(error) {
  const explanation = {
    xml: 'ما قدرنا نقرأ الملف. تأكّد إنه ملف SVG سليم.',
    'not-svg': 'الملف مش SVG.',
    entity: 'الملف فيه تعريفات XML خاصة. احفظ نسخة SVG عادية وجرّبها.',
    size: 'حجم الملف أكبر من الحد الحالي (١٥ ميغابايت).',
  };
  byId('error').textContent = explanation[error.message] || 'تعذّرت قراءة الملف. جرّب حفظه بترميز UTF-8.';
  byId('error').hidden = false;
  byId('status').textContent = '';
}

function showDemo(demo) {
  revision++;
  begin(`${demo}.svg`, demo);
  try { report(Demo[demo]); } catch (error) { fail(error); }
}
for (const button of buttons) byId(button).addEventListener('click', () => showDemo(button));
byId('file').addEventListener('change', async ({target}) => {
  const file = target.files[0];
  if (!file) return;
  target.value = '';
  const thisRun = ++revision;
  begin(file.name);
  try {
    if (file.size > 15 * 1024 * 1024) throw new Error('size');
    const source = SvgCheck.decode(await file.arrayBuffer());
    if (thisRun === revision) report(source);
  } catch (error) {
    if (thisRun === revision) fail(error);
  }
});
showDemo(location.hash === '#after' ? 'after' : 'before');
