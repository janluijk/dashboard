'use server';

import { revalidatePath } from 'next/cache';
import { getListener } from '@/lib/aotw/session';
import { AotwError, addAlbum, addComment, deleteComment, ratePick, removeAlbum } from '@/lib/aotw/store';

export type ActionResult = { error: string | null };

async function run(work: (listenerId: string) => Promise<void>): Promise<ActionResult> {
  const listener = await getListener();
  const isAuthed = !!listener;
  if (!isAuthed) {
    return { error: 'Log opnieuw in.' };
  }
  const error = await work(listener.id).then(() => null, (failure: unknown) => {
    const isExpected = failure instanceof AotwError;
    if (!isExpected) {
      console.error('Album action failed', failure);
    }
    return isExpected ? failure.message : 'Mislukt, probeer opnieuw.';
  });
  revalidatePath('/album', 'layout');
  return { error };
}

export async function rateAction(pickId: number, score: number): Promise<ActionResult> {
  return run((listenerId) => ratePick(listenerId, pickId, score));
}

export async function commentAction(pickId: number, body: string): Promise<ActionResult> {
  return run((listenerId) => addComment(listenerId, pickId, body));
}

export async function deleteCommentAction(commentId: number): Promise<ActionResult> {
  return run((listenerId) => deleteComment(listenerId, commentId));
}

export async function addAlbumAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run((listenerId) => addAlbum(listenerId, String(form.get('title') ?? ''), String(form.get('artist') ?? '')));
}

export async function removeAlbumAction(albumId: number): Promise<ActionResult> {
  return run((listenerId) => removeAlbum(listenerId, albumId));
}
