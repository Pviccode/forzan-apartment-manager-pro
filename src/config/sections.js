// Physical section definitions - the apartment's three rentable sections
export const SECTIONS = {
  'two-bed': {
    id: 'two-bed',
    label: 'Two-Bed Unit',
    color: '#28558C',
    tailwind: 'two-bed'
  },
  'big-studio': {
    id: 'big-studio',
    label: 'Big Studio',
    color: '#C2652A',
    tailwind: 'big-studio',
  },
  'small-studio': {
    id: 'small-studio',
    label: 'Small Studio',
    color: '#2D7A5A',
    tailwind: 'small-studio',
  },
};

export const SECTION_LIST = Object.values(SECTIONS);