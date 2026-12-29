export const COVERS: Record<string, { label: string; css: string }> = {
  cherry: { label: 'Cherry', css: 'linear-gradient(135deg, #be123c, #6d0f2e)' },
  ocean: { label: 'Ocean', css: 'linear-gradient(135deg, #0369a1, #1e1b6b)' },
  forest: { label: 'Forest', css: 'linear-gradient(135deg, #15803d, #0b3b2c)' },
  grape: { label: 'Grape', css: 'linear-gradient(135deg, #7e22ce, #3b0764)' },
  denim: { label: 'Night', css: 'linear-gradient(135deg, #334155, #0f172a)' },
}
export const PAPERS: Record<string, string> = { lined: 'Lined', grid: 'Squares', dots: 'Dots', plain: 'Plain' }
export const INKS: Record<string, { label: string; css: string }> = {
  blue: { label: 'Blue', css: '#1e3a8a' }, black: { label: 'Black', css: '#1f2937' }, red: { label: 'Red', css: '#9f1239' }, green: { label: 'Green', css: '#14532d' },
}
export const DEFAULTS = { cover: 'cherry', paper: 'lined', ink: 'blue', hand: true }
