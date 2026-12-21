import type { BrowserWindow, WebContents } from 'electron';
import { setTimeout } from 'node:timers/promises';

export async function verifyAssistantControls(window: BrowserWindow, page: WebContents) {
  const original = globalThis.fetch;
  const shell = window.webContents;
  let calls = 0;
  try {
    globalThis.fetch = async (url, init) => {
      const body = String(init?.body);
      calls++;
      if (String(url).endsWith(':generateContent') && body.includes('audio/wav')) {
        return Response.json({ candidates: [{ content: { parts: [{ text: 'Synthetic spoken question' }] } }] });
      }
      if (!String(url).includes(':streamGenerateContent')) throw new Error('Unexpected provider request');
      const text = body.includes('image/jpeg') && body.includes('time and space complexity') ? 'Screenshot received'
        : body.includes('Synthetic spoken question') && body.includes('Screenshot received') ? 'Context restored' : 'Missing context';
      const chunk = { candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }] };
      return new Response(`data: ${JSON.stringify(chunk)}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
    };
    await exerciseAssistant(window, page);
    if (calls !== 3) throw new Error('Unexpected number of assistant requests.');
  } finally {
    globalThis.fetch = original;
    await shell.executeJavaScript("window.papa.removeProviderKey('gemini')");
  }
}

async function exerciseAssistant(window: BrowserWindow, page: WebContents) {
  const shell = window.webContents;
  window.show();
  shell.focus();
  async function waitFor(expression: string, label: string) {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (await shell.executeJavaScript(expression)) return;
      await setTimeout(75);
    }
    const alerts = await shell.executeJavaScript("Array.from(document.querySelectorAll('[role=alert]'), el => el.textContent)");
    throw new Error(`Assistant check failed for ${label}. ${JSON.stringify(alerts)}`);
  }
  const button = (label: string) => `Array.from(document.querySelectorAll('button')).find(b => b.textContent === '${label}')`;
  const click = async (label: string) => {
    await waitFor(`Boolean(${button(label)})`, label);
    await shell.executeJavaScript(`${button(label)}.click()`, true);
  };
  await click('Assistant');
  const reply = "document.querySelector('[data-assistant-response] p.whitespace-pre-wrap')";
  await waitFor(`Boolean(${reply})`, 'restore reply');
  const externalKey = await shell.executeJavaScript(`(async () => {
    const registered = await window.papa.externalQuestion(true);
    const released = await window.papa.externalQuestion(false);
    return registered && !released;
  })()`);
  if (!externalKey) throw new Error('Windows Ctrl+Enter registration failed.');
  for (const [keyCode, size] of [['Up', 15], ['Down', 14]] as const) {
    shell.sendInputEvent({ type: 'keyDown', keyCode, modifiers: ['control', 'alt'] });
    shell.sendInputEvent({ type: 'keyUp', keyCode, modifiers: ['control', 'alt'] });
    await waitFor(`getComputedStyle(${reply}).fontSize === '${size}px'`, 'rendered font size');
  }
  await page.executeJavaScript("document.body.innerText = 'Given a sorted array, find the first occurrence of a target in logarithmic time.'");
  await click('Capture page');
  await waitFor("Boolean(document.querySelector('aside img'))", 'active page preview');
  shell.sendInputEvent({ type: 'keyDown', keyCode: 'Enter', modifiers: ['control'] });
  shell.sendInputEvent({ type: 'keyUp', keyCode: 'Enter', modifiers: ['control'] });
  await waitFor("Boolean(document.querySelector('aside img')) && document.body.innerText.includes('API key')", 'image submission without a key');
  await click('Discard screenshot');
  await shell.executeJavaScript("window.papa.saveProviderKey('gemini', 'local-test-fixture')");
  await click('Capture page');
  await waitFor("Boolean(document.querySelector('aside img'))", 'active page preview with key');
  shell.focus();
  shell.sendInputEvent({ type: 'keyDown', keyCode: 'Enter', modifiers: ['control'] });
  shell.sendInputEvent({ type: 'keyUp', keyCode: 'Enter', modifiers: ['control'] });
  await waitFor("document.body.innerText.includes('Screenshot received')", 'streamed image reply');
  await click('AI listener');
  await click('Start with consent');
  await waitFor("document.body.innerText.includes('Meet audio · listening')", 'tab audio activation');
  await click('Stop listener');
  await waitFor(`Boolean(${button('AI listener')})`, 'listener stop');
  await click('AI listener');
  await click('Start with consent');
  await waitFor("document.body.innerText.includes('Meet audio · listening')", 'reactivation');
  await page.executeJavaScript(`(() => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    tone.connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.8);
  })()`, true);
  await waitFor("document.body.innerText.includes('Context restored')", 'transcript and contextual reply');
  await click('Stop listener');
  await click('AI listener');
  await waitFor("document.querySelector('select[aria-label=\"Audio input\"]')?.options.length === 4", 'listener source choices');
  await shell.executeJavaScript(`(() => {
    const selector = document.querySelector('select[aria-label="Audio input"]');
    selector.value = 'microphone';
    selector.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await click('Start with consent');
  await waitFor("document.body.innerText.includes('Microphone · listening')", 'synthetic microphone activation');
  await click('Stop listener');
  window.hide();
}
