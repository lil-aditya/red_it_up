import { tileAt, type Feature, type PublicPuzzle } from '../../shared/puzzle';

export type Kind = Feature | 'paper';

export const kindOf = (tile: string): Kind | null => {
  switch (tile) {
    case 'o':
      return 'paper';
    case 'x':
      return 'star';
    case '^':
      return 'sky';
    case 'd':
      return 'double';
    case 'w':
      return 'soaked';
    default:
      return null;
  }
};

export const kindAt = (puzzle: PublicPuzzle, cell: number): Kind | null => kindOf(tileAt(puzzle.grid, cell));

export const KIND_INFO: Record<Kind, { name: string; rule: string }> = {
  paper: { name: 'Paper lantern', rule: 'Passes its flame to the lanterns beside it.' },
  star: { name: 'Star lantern', rule: 'Passes its flame to the four diagonal lanterns.' },
  sky: { name: 'Sky lantern', rule: 'Rises, lighting every lantern above it.' },
  double: { name: 'Double wick', rule: 'Needs flame from two different lanterns, or a match.' },
  soaked: { name: 'Soaked lantern', rule: 'Too wet. It never lights.' },
};
