/* app.js — محمّل صغير: بيفكّ ملف التطبيق المضغوط ويشغّله.
   الملف الأصلي بالمستودع app.pack.txt (مضغوط base64) لأن محرّر GitHub ما بيقبل الملف الكبير. */
(function () {
  function fail(msg) {
    var d = document.createElement('div');
    d.style.cssText = 'padding:16px;font:14px system-ui;color:#9b2f22;background:#fff;direction:rtl';
    d.textContent = 'ما زبط تحميل التطبيق: ' + msg;
    document.body.appendChild(d);
  }
  function boot(code) {
    try { (0, eval)(code); } catch (e) { fail(e && e.message ? e.message : 'خطأ'); }
  }
  fetch('app.pack.txt?v=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.text(); })
    .then(function (b64) {
      var bin = atob(b64.replace(/\s+/g, ''));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (typeof DecompressionStream === 'undefined') { fail('متصفح قديم — حدّث كروم'); return; }
      var ds = new DecompressionStream('gzip');
      var stream = new Blob([bytes]).stream().pipeThrough(ds);
      return new Response(stream).text().then(boot);
    })
    .catch(function (e) { fail(e && e.message ? e.message : 'شبكة'); });
})();
