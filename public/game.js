export const pointsFor = stage => {
  if (!Number.isInteger(stage) || stage < 1 || stage > 4) throw new Error('Indice invalide.');
  return 5 - stage;
};
export function reviewChange(answer, player, action, id) {
  const key = String(answer.round), wins = { ...player.wins };
  if (action === 'accept') {
    if (answer.status === 'accepted') throw new Error('Cette réponse est déjà validée.');
    if (wins[key]) throw new Error('Ce joueur a déjà trouvé ce film.');
    wins[key] = id;
    return { status: 'accepted', score: player.score + pointsFor(answer.stage), wins };
  }
  if (action === 'undo') {
    if (answer.status !== 'accepted' || wins[key] !== id) throw new Error('Cette validation ne peut pas être annulée.');
    delete wins[key];
    return { status: 'pending', score: player.score - pointsFor(answer.stage), wins };
  }
  if (answer.status === 'accepted') throw new Error('Annulez d’abord la validation.');
  return { status: action === 'reject' ? 'rejected' : 'pending', score: player.score, wins };
}
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
