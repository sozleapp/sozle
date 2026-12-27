// On-screen Azerbaijani keyboard — the standard Azerbaijani QWERTY layout, so
// the on-screen keys sit exactly where the physical keys produce them (ü on the
// W spot, ö/ğ on the bracket keys, ı/ə at the end of the home row, ç/ş on the
// comma/period keys). Enter and Backspace flank the shorter last row.
// Stored lowercase (the game's canonical form); the UI uppercases for display.
export const KEYBOARD_ROWS: string[][] = [
  ['q', 'ü', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'ö', 'ğ'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ı', 'ə'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'ç', 'ş'],
]

export const ENTER_KEY = 'enter'
export const BACKSPACE_KEY = 'backspace'
