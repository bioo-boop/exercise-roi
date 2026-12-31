// 운동 픽토그램. 48x48, 선 굵기 하나로 통일
const ICON = (() => {
  const h = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`, p = d => `<path d="${d}"/>`, c = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const wave = 'q4.75-4 9.5 0t9.5 0 9.5 0 9.5 0';
  const D = {
    pen: p('M20 4H28V10M20 4V10M17 10H31V36H17zM17 18H31M17 26H31M19 36L20 43H28L29 36'),
    gym: h(24, 15) + p('M5 8H43M10 3.500V12.500M38 3.500V12.500M14 8L16 18L24 22.500L32 18L34 8M24 22.500V31M17 44V36L24 31L31 36V44'),
    pt: h(14, 9) + p('M14 15.500V29M14 29L9 43M14 29L19 43M14 18L23 23L29 20') + h(35, 17) + p('M35 23L31 33L39 34L37 43M34 24L25 28'),
    crossfit: p('M16.500 21C12 5 36 5 31.500 21') + c(24, 31, 12),
    body: h(39, 16) + p('M34 21L20 28L5 38M33 22L35 31L32 40M3 42H45'),
    swim: h(36, 19) + p('M7 27L20 19L30 27M20 19L25 11L35 11') + p('M5 35' + wave) + p('M5 43' + wave),
    run: h(31, 8) + p('M27 14.500L21 27M27 15L17 17L13 24M27 15L33 22L40 20M21 27L30 32L27 43M21 27L17 36L7 36'),
    cycle: c(10.5, 35, 7.5) + c(37.5, 35, 7.5) + h(33, 8) + p('M28 13L18 21L26 27L23 36M28 13L32 21H38'),
    bike: c(33, 34, 7) + p('M8 45H42M14 45V26M9 25H18M33 27L30 17H37') + h(23, 7) + p('M20 13L14 24L25 27L26 36M20 14L30 19'),
    hike: p('M4 43L18 20L26 33L32 24L44 43Z') + p('M18 20V6L28 9.500L18 13'),
    walk: h(26, 7) + p('M25 13.500L23.500 27M25 14.500L18 20L17 27M25 14.500L31 20L35 24M23.500 27L30 34L32 44M23.500 27L20 36L14 43'),
    pilates: h(11, 14) + p('M14 20L22 35L42 15M15 22L31 22M6 42H42'),
    yoga: h(24, 8) + p('M24 14.500V30M24 17L14 25L10 34M24 17L34 25L38 34M8 41C16 41 20 35 24 31C28 35 32 41 40 41M17 42H31'),
    stretch: h(31, 13) + p('M27 18L21 29M27 18C24 8 32 4 41 6M27 18L20 23M21 29L15 44M21 29L30 44'),
    badminton: c(12, 36, 5.5) + p('M14 30L24 7L41 24L18 34M24 7C33 8 40 15 41 24M16 32L33 14M20 21L28 29'),
    dance: h(23, 11) + p('M23 17.500L25 30M23 19L14 15L10 6M23 19L32 22L39 15M25 30L16 35L17 44M25 30L33 35L41 41') + h(38, 7.500, 2.200) + p('M40 7V1L45 3'),
    ballet: h(28, 8) + p('M27 14.500L23 27L25 44M23 27L5 21M27 16.500L40 9M27 16.500L14 13M17 30L30 25'),
    tennis: `<ellipse cx="30" cy="17" rx="10" ry="13" transform="rotate(40 30 17)"/>` + p('M21.500 27L8 43M24 11L37 23M31 7L24 25') + h(9, 15, 3.6),
  };
  const svg = (inner, box = 48, w = 2.6) => `<svg viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  return Object.fromEntries(Object.entries(D).map(([k, v]) => [k, svg(v)]));
})();
