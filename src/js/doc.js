// The open report. Everyone may read D; only setReport (called from load in main.js) replaces it
import { findLabels } from './scan.js';
import * as TL from './model.js';

export let D = TL.newReport();
export const setReport = d => { D = d; };
export const processed = new Map(); // figure name → { data, warnings } after processing for the engine

// A key (of a figure, table, equation or reference) is unique in the whole report
export const hasKey = k => findLabels(D.text).some(x => x.key === k) || D.refs.some(r => r.key === k);
export function newKey(prefix, name = '') {
  const t = name.replace(/\.[^.]*$/, '').replace(/[^\p{L}\d_-]+/gu, '-').replace(/^-+|-+$/g, ''); let k = t ? `${prefix}-${t}` : `${prefix}-1`;
  for (let i = 2; hasKey(k); i++) k = t ? `${prefix}-${t}-${i}` : `${prefix}-${i}`; return k;
}
export const cleanKey = s => s.replace(/[^\p{L}\d_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const usesFigure = n => D.text.includes(`"${n}"`) || D.meta.backgroundImage === n || D.meta.logo === n;
// Text the tool fills in, in the language of the report
export const FIRST_ENTRY = { ja: '初版', en: 'First issue', vi: 'Bản đầu' };
export const CAPTION = { ja: '説明', en: 'Caption', vi: 'Chú thích' };
