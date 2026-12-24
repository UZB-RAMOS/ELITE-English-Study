/** Decoration around an avatar. Drawn over the picture on a 100 × 100 box. */
export const FRAMES: Record<string, string> = {
  'frame-plain': '',
  'frame-ruler':
    '<rect x="4" y="4" width="92" height="92" rx="6" fill="none" stroke="#E8B765" stroke-width="9"/><rect x="6.500" y="6.500" width="87" height="87" rx="4" fill="none" stroke="#6F4A29" stroke-width="4" stroke-dasharray="1.400 5.850"/>',
  'frame-pencil':
    '<rect x="4" y="4" width="92" height="92" rx="14" fill="none" stroke="#6F4A29" stroke-width="3"/><rect x="7" y="7" width="86" height="86" rx="10" fill="none" stroke="#161213" stroke-width="1.500" stroke-dasharray="60 5 24 7"/><path d="m70 90 5-9 21-21 8 8-21 21Z" fill="#E8B765"/><path d="m70 90 5-9 8 8Z" fill="#F3E2C4"/><path d="m70 90 2-4 3 3Z" fill="#161213"/><path d="m93 63 3-3 8 8-3 3Z" fill="#A9522A"/>',
  'frame-gold':
    '<rect x="4" y="4" width="92" height="92" rx="12" fill="none" stroke="#C8934A" stroke-width="8"/><rect x="4" y="4" width="92" height="92" rx="12" fill="none" stroke="#F6DFB4" stroke-width="2.500"/>',
  'frame-laurel':
    '<rect x="4" y="4" width="92" height="92" rx="46" fill="none" stroke="#161213" stroke-width="7"/><path d="M12 62q2 20 18 28-2-18-18-28ZM88 62q-2 20-18 28 2-18 18-28ZM30 90q10 8 20 4-8-8-20-4ZM70 90q-10 8-20 4 8-8 20-4Z" fill="#E8B765"/>',
};
