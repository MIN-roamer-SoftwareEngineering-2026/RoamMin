export const initialLook = { skin: 1, hair: 0, ink: 0, coat: 0, gear: 0 },
  palettes = {
    skin: ["#f5d6b3", "#e6b38d", "#c18b64", "#8c5c44"],
    ink: ["#302a2b", "#694638", "#484f5e"],
    coat: ["#44735e", "#c2674f", "#4e7992", "#c6a652"],
  };

export const lookChoices = {
  skin: ["浅杏", "小麦", "暖棕", "深棕"],
  hair: ["短发", "齐耳", "卷发", "长发"],
  ink: ["墨黑", "栗棕", "灰蓝"],
  coat: ["苔绿", "砖红", "海蓝", "麦黄"],
  gear: ["小背包", "圆眼镜", "相机"],
};

export function avatarImage(person: typeof initialLook) {
  const a = person,
    h = palettes.ink[a.ink],
    c = palettes.coat[a.coat],
    skin = palettes.skin[a.skin];
  const hairBack = [
      "",
      '<path d="M37 69Q27 109 40 127L53 125H103L115 122Q113 87 108 68Z"/>',
      '<path d="M39 59Q23 70 33 88Q25 103 41 110L107 112Q129 102 117 86Q127 65 108 57Z"/>',
      '<path d="M41 57Q31 74 35 108L28 137Q38 146 56 136L98 139Q116 150 124 136L116 103Q121 69 102 54Z"/>',
    ][a.hair],
    bangs = [
      "M37 80Q34 42 62 43Q71 32 91 45Q116 44 115 79L104 78L98 65Q83 81 62 76L69 66Q52 78 43 77Z",
      "M35 83Q33 41 70 39Q106 35 115 74L111 95L102 81L98 66L94 78L55 78L53 69L45 88Z",
      "M37 83Q24 77 34 65Q30 49 48 48Q55 32 70 40Q86 26 96 41Q116 39 115 57Q128 68 111 82L101 71Q88 77 83 63Q70 80 61 67Q53 78 44 75Z",
      "M35 85Q30 40 72 38Q110 36 115 79L110 94L104 76Q85 69 78 55Q67 72 46 79L42 94Z",
    ][a.hair];
  const accessory =
    a.gear === 1
      ? '<g fill="none" stroke="#3b4240" stroke-width="2.7"><circle cx="60" cy="90" r="10"/><circle cx="91" cy="90" r="10"/><path d="M70 89q5-4 11 0M50 86l-8-3m59 3 8-3"/></g>'
      : a.gear === 2
        ? '<path d="M55 126l17 25h10l17-25" fill="none" stroke="#54463b" stroke-width="3"/><g fill="#455a59" stroke="#343c39" stroke-width="2"><rect x="63" y="146" width="30" height="19" rx="4"/><circle cx="78" cy="155" r="6" fill="#b9d1c5"/></g>'
        : '<g fill="none" stroke="#c1a56e" stroke-width="7"><path d="M55 128q-7 12-6 28m48-28q8 11 8 28"/></g>';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="150" height="174" viewBox="0 0 150 174"><rect width="150" height="174" rx="26" fill="#efe9d8"/><circle cx="76" cy="85" r="54" fill="#fff5db"/><g fill="' +
    h +
    '">' +
    hairBack +
    '</g><g stroke="#53483c" stroke-width="2.2" stroke-linejoin="round"><path fill="' +
    c +
    '" d="M25 174q0-34 25-43l18-6h15l19 6q23 10 24 43Z"/><path d="M64 115v12l11 12 12-12v-13" fill="' +
    skin +
    '"/><path fill="' +
    skin +
    '" d="M39 79q-11-3-7 11 2 7 11 8 4 22 31 25 27 0 33-25 12 0 12-13 0-7-8-6 0-35-35-35-35 0-37 35Z"/><path fill="' +
    h +
    '" d="' +
    bangs +
    '"/></g><g fill="#39352e"><ellipse cx="60" cy="90" rx="2.7" ry="3.3"/><ellipse cx="91" cy="90" rx="2.7" ry="3.3"/></g><g fill="#d88879" opacity=".56"><ellipse cx="52" cy="100" rx="7" ry="3"/><ellipse cx="98" cy="100" rx="7" ry="3"/></g><path d="M69 106q7 6 14-1" fill="none" stroke="#9e6151" stroke-width="2.6" stroke-linecap="round"/>' +
    accessory +
    "</svg>";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
