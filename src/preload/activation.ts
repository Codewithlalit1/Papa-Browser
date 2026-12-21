import { ipcRenderer } from 'electron';

window.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('form')!;
  const input = document.querySelector('input')!;
  const message = document.querySelector('output')!;
  const retry = document.querySelector('#retry') as HTMLButtonElement;
  async function submit(key?: string) {
    const fields = document.querySelector('fieldset')!;
    fields.disabled = true;
    input.value = '';
    message.textContent = 'Checking license…';
    try { message.textContent = await ipcRenderer.invoke('license:submit', key); }
    catch { message.textContent = 'Unable to check your license. Please retry.'; }
    finally { fields.disabled = false; }
  }
  form.onsubmit = (event) => { event.preventDefault(); void submit(input.value.trim()); };
  retry.onclick = () => { void submit(); };
});
