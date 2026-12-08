const paths = {
  wolf:'<path d="M12 1 22 5v8c0 5-4 8-10 10C6 21 2 18 2 13V5z"/><path fill="currentColor" stroke="none" d="m5 6 5 3 2-2 2 2 5-3-2 6 1 2-3-1-1 4-2 3-2-3-1-4-3 1 1-2z"/><path stroke="#1a1a12" d="m9 12 1 1m5-1-1 1m-3 3h2"/>',
  home:'<path d="m3 11 9-7 9 7M5 10v10h14V10M9 20v-6h6v6M12 4V2m0 0h5"/>',
  swords:'<path d="m3 3 5 1 11 11-4 4L4 8zM14 20l6-6m-2 4 3 3m0-18-5 1-3 3M3 21l3-3m0-3-2 2 3 3m3-7-3 3"/>',
  crown:'<path d="m3 7 4 4 5-7 5 7 4-4-2 12H5zM6 16h12"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 4 5 14 0 18-5-4-5-14 0-18Z"/>',
  book:'<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14"/>',
  flag:'<path d="M5 22V3m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
  coin:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="m12 9 2 3-2 3-2-3z"/>',
  star:'<path d="m12 2 2.8 6.5 7.2.7-5.5 4.8 1.7 7-6.2-3.8L5.8 21l1.7-7L2 9.2l7.2-.7z"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 2 4 3-1 1-3 3 1 2-3-1-3 2-2-2-3-3-1-1-3z"/>',
  hammer:'<path d="m3 19 9-9m-7 11 9-9M10 6l4-4 7 7-4 4zM3 19l2 2"/>',
  stone:'<path d="M4 21h16M7 21V6l5-3 5 3v15m-7-12 4 3-4 3m2-8v11"/>',
  shield:'<path d="M12 3 3 7v5c0 4 4 8 9 10 5-2 9-6 9-10V7zM12 7v10m-4-5h8"/>',
  pin:'<path d="M12 22c4-5 7-8 7-12a7 7 0 0 0-14 0c0 4 3 7 7 12z"/><circle cx="12" cy="10" r="2"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  bow:'<path d="M20 4C14 1 5 5 4 20c15-1 19-10 16-16zM4 20 20 4M5 5l13 13m-1-5 1 5-5-1"/>',
  spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16"/>',
  pause:'<path d="M9 5v14m6-14v14"/>',
  volume:'<path d="M3 9v6h4l5 4V5L7 9zM15 9c2 1 2 5 0 6m3-9c4 3 4 9 0 12"/>',
  muted:'<path d="M3 9v6h4l5 4V5L7 9zM16 10l5 5m0-5-5 5"/>',
  music:'<path d="M9 18V5l11-3v13M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.4"/><ellipse cx="17" cy="15" rx="3" ry="2.4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
};
export function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24">'+(paths[name] || paths.star)+'</svg>';}
export function decorate(root=document){root.querySelectorAll('[data-icon]').forEach(node=>{node.innerHTML=icon(node.dataset.icon);});}
