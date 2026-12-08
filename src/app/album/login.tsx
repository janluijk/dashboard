import { isDevLoginEnabled, listMembers } from '@/lib/aotw/store';
import { Avatar } from './ui';

const LOGIN_ERRORS: Record<string, string> = {
  mislukt: 'Inloggen mislukt.',
  'geen-lid': 'Dit account zit niet in de server.',
};

export async function DiscordLogin({ error }: { error?: string }) {
  const devMembers = isDevLoginEnabled() ? await listMembers() : [];
  const message = LOGIN_ERRORS[error ?? ''];
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <div className="aotw-pulse absolute h-[36rem] w-[36rem] rounded-full bg-accent/20 blur-[120px]" />
      <div className="aotw-rise relative w-full max-w-sm text-center">
        <h1 className="serif text-5xl leading-none">Album van de week</h1>
        {message && <p className="mt-6 text-sm text-accent">{message}</p>}
        <a
          href="/api/aotw/login"
          className="mt-10 inline-flex items-center gap-2 rounded-full bg-[#5865f2] px-6 py-3 font-medium text-white transition hover:scale-105 hover:bg-[#4752c4]"
        >
          Log in met Discord
        </a>
        {devMembers.length > 0 && (
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            {devMembers.map((member) => (
              <a
                key={member.id}
                href={`/api/aotw/dev-login?as=${encodeURIComponent(member.id)}`}
                className="flex flex-col items-center gap-1 text-xs text-muted transition hover:-translate-y-1 hover:text-ink"
              >
                <Avatar member={member} size={44} />
                {member.name}
              </a>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
