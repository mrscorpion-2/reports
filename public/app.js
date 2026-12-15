const form = document.querySelector('#reportForm');
const submitBtn = document.querySelector('#submitBtn');
const result = document.querySelector('#submitResult');
const summary = document.querySelector('#summary');
const charCount = document.querySelector('#charCount');
const evidence = document.querySelector('#evidence');
const fileList = document.querySelector('#fileList');
document.querySelector('#year').textContent = new Date().getFullYear();

summary.addEventListener('input', () => charCount.textContent = `${summary.value.length} / 1500`);
evidence.addEventListener('change', () => {
  const files = [...evidence.files];
  fileList.textContent = files.length ? files.map(f => `${f.name} (${(f.size / 1024 / 1024).toFixed(2)} MB)`).join(' · ') : '';
  if (files.length > 3) fileList.textContent = 'Please select no more than 3 files.';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  result.hidden = true;
  if (evidence.files.length > 3) return showResult('Please select no more than 3 evidence files.', true);
  submitBtn.disabled = true;
  submitBtn.querySelector('span').textContent = 'Submitting…';
  try {
    const response = await fetch('/api/reports', { method: 'POST', body: new FormData(form) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not submit your case.');
    result.className = 'result';
    result.innerHTML = `Your report has been recorded in this portal.<span class="reference-code"></span><span class="result-note">Save this reference to look up your case later. This is not a WhatsApp report confirmation.</span>`;
    result.querySelector('.reference-code').textContent = data.report.reference;
    result.hidden = false;
    document.querySelector('#reference').value = data.report.reference;
    form.reset(); charCount.textContent = '0 / 1500'; fileList.textContent = '';
  } catch (error) { showResult(error.message, true); }
  finally { submitBtn.disabled = false; submitBtn.querySelector('span').textContent = 'Submit case securely'; }
});
function showResult(message, isError) {
  result.className = `result${isError ? ' error' : ''}`;
  result.textContent = message;
  result.hidden = false;
}

document.querySelector('#lookupForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const ref = document.querySelector('#reference').value.trim();
  const target = document.querySelector('#lookupResult');
  target.textContent = 'Looking up case…';
  try {
    const response = await fetch(`/api/reports/${encodeURIComponent(ref)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Lookup failed.');
    target.textContent = '';
    const title = document.createElement('b'); title.textContent = data.report.reference;
    const details = document.createElement('div');
    details.textContent = `${data.report.category} · ${data.report.status} · ${new Date(data.report.createdAt).toLocaleString()}`;
    const note = document.createElement('p'); note.textContent = data.note;
    target.append(title, details, note);
  } catch (error) { target.textContent = error.message; }
});