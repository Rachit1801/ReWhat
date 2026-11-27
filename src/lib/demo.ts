import { parseTranscript } from './parser';
import type { ParsedChat } from './types';

export const demoPicture = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#c7dce0"/><stop offset="1" stop-color="#e9e6c5"/></linearGradient><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#81aba3"/><stop offset="1" stop-color="#34786c"/></linearGradient></defs><path fill="url(#sky)" d="M0 0h800v520H0z"/><circle cx="610" cy="115" r="44" fill="#f9edc5"/><path d="M0 235Q220 200 430 240T800 220V520H0" fill="url(#sea)"/><path d="M0 180Q140 168 230 290L370 370 320 520H0" fill="#3f5842"/><path d="M0 230Q120 222 170 315L320 400 250 520H0" fill="#627346"/><path d="M0 340Q160 300 240 382L370 435 330 520H0" fill="#a49c65"/><path d="M65 520Q280 420 225 340Q190 300 164 300" stroke="#e7d5af" stroke-width="32" fill="none"/><path d="M440 340q70 18 150-3m-125 35q70 18 150-3m-50 40q70 18 150-3" fill="none" stroke="#c8dfcf" stroke-width="3" opacity=".55"/><path d="M88 278v-42h74v42" fill="#e5ddc2"/><path d="m78 240 47-34 47 34" fill="#a36c4a"/><path d="M116 278v-22h17v22" fill="#4b6152"/><g fill="#354e37"><path d="m36 294 18-72 18 72zM172 300l16-61 17 61zM4 351l25-92 24 92z"/></g><text x="750" y="485" text-anchor="end" fill="#f4f3d6" font-family="sans-serif" font-size="15" letter-spacing="4">OFF THE GRID</text></svg>`;
export function createDemo(): ParsedChat {
  const result = parseTranscript(`03/07/2026, 09:00 am - Messages in this demo are made up. Your real chats stay on your device.
03/07/2026, 09:02 am - Alex: Emergency coffee? ☕
03/07/2026, 09:03 am - You: Meet you at the corner.
04/07/2026, 10:10 am - You: That bakery was worth the queue.
14/08/2026, 06:05 pm - You: Emergency coffee is now officially a thing. ☕
14/08/2026, 06:06 pm - Alex: Put it on the calendar.
14/08/2026, 06:07 pm - You: Friday, same corner?
15/08/2026, 09:14 am - Alex: Already here.
15/08/2026, 09:15 am - You: Save me a seat!
04/09/2026, 08:14 am - Alex: Emergency coffee and a walk? ☕
04/09/2026, 08:15 am - You: I found a route along the river.
04/09/2026, 08:17 am - Alex: The one past the bridge?
04/09/2026, 08:18 am - You: Exactly. See you out there.
05/09/2026, 07:07 pm - You: That was a good detour.
06/09/2026, 08:45 am - Alex: We should make it a regular thing.
07/09/2026, 09:40 am - You: Next time let's get out of town. 🌿
07/09/2026, 09:42 am - Alex: I've got a few ideas.
01/10/2026, 06:30 pm - You: Still thinking about that weekend away. 🌿
02/10/2026, 08:12 am - Alex: I found a place near the coast.
02/10/2026, 08:14 am - You: Send me the details.
09/10/2026, 08:00 am - Alex: Emergency coffee before we plan? ☕
09/10/2026, 08:01 am - You: Yes, let’s pick a weekend.
09/10/2026, 08:02 am - Alex: How about next Saturday?
09/10/2026, 08:04 am - You: Saturday works.
09/10/2026, 08:05 am - Alex: I'll bring breakfast.
09/10/2026, 08:06 am - You: I'll pack the picnic blanket.
09/10/2026, 08:07 am - Alex: Let's aim for nine.
09/10/2026, 08:09 am - You: It's a plan.
17/10/2026, 10:40 am - Alex: A little escape this weekend? 🌿
17/10/2026, 10:41 am - You: I'm in. Somewhere with no notifications.
17/10/2026, 10:42 am - Alex: coast.jpg (file attached)
Found our spot.
17/10/2026, 10:43 am - You: Okay, that's an easy yes. ☀️
17/10/2026, 10:44 am - Alex: Coffee, the coast, and absolutely no plans.
17/10/2026, 10:45 am - You: The best kind of plans.
18/10/2026, 8:15 am - Alex: On my way! Bringing the good coffee ☕
18/10/2026, 8:16 am - You: See you in ten.
18/10/2026, 6:32 pm - You: We should do this more often.
18/10/2026, 6:34 pm - Alex: *Absolutely.* Same time next weekend?`, [{ id: 'demo-coast', path: 'coast.jpg', size: demoPicture.length }]);
  result.title = 'Alex'; return result;
}
