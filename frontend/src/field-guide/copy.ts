import { useTranslation } from "react-i18next";
import english from "./field-en.json";

const fieldEnglish: Readonly<Record<string, string>> = english;
const chinesePhrases: Record<string, string> = {
  自定义部位: "调整{part}",
  查看指定行程地标: "查看行程「{trip}」的沿途地标",
  目的地插画: "{place}地标插画",
  景点来信: "邮 {place}来信",
  附上签名: "附上我的分身签名「{signature}」",
};
const original = (text: string) => chinesePhrases[text] ?? text;
const translate = (text: string) => fieldEnglish[text] ?? text;

// Only pass editorial copy here. Account names, signatures, and saved trips belong to the traveler.
export function useFieldCopy() {
  const { i18n } = useTranslation();
  return i18n.language.startsWith("en") ? translate : original;
}
