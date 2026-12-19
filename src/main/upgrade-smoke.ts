import type { Session } from 'electron';
import type { Bookmarks } from './bookmarks';
import type { Conversations } from './conversations';
import type { ProviderKeys } from './provider-keys';
import { verifyProfileCookies } from './smoke-test';
import type { TabSession } from './tab-session';

const WEBSITE = 'https://upgrade-fixture.invalid/';
const KEY_FIXTURE = 'upgrade-storage-fixture';

export async function verifyUpgrade(phase: 'seed' | 'verify', profile: Session, tabs: TabSession,
  bookmarks: Bookmarks, conversations: Conversations, keys: ProviderKeys,
): Promise<void> {
  if (phase === 'seed') {
    tabs.save({
      activeId: 'fixture-tab', revision: 1, canReopen: false,
      tabs: [{ id: 'fixture-tab', title: 'Upgrade fixture', url: WEBSITE, canGoBack: false, canGoForward: false, loading: false }],
    });
    bookmarks.toggle(WEBSITE, 'Upgrade fixture');
    const chat = conversations.create('gemini');
    const { reply } = conversations.beginTurn(chat.id, 'Upgrade fixture');
    conversations.saveReply(reply.id, 'Saved reply', 'complete');
    await keys.save('gemini', KEY_FIXTURE);
    await verifyProfileCookies(profile, 'seed');
    return;
  }

  const tab = tabs.read();
  const conversation = conversations.selected();
  if (tab?.activeId !== 'fixture-tab' || tab.tabs[0]?.url !== WEBSITE || !bookmarks.has(WEBSITE)
    || !conversation || conversations.messages(conversation).at(-1)?.text !== 'Saved reply'
    || await keys.read('gemini') !== KEY_FIXTURE) {
    throw new Error('The upgrade failed to preserve the browser and assistant profile.');
  }
  await verifyProfileCookies(profile, 'verify');
  keys.remove('gemini');
}
