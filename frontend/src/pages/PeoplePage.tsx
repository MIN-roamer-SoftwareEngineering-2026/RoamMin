import { BuddyBoard } from "../field-guide/BuddyScene";
import { useCompanionVisible } from "../components/TravelCompanion";

export function PeoplePage() {
  const visible = useCompanionVisible();
  return <BuddyBoard showPet={visible} />;
}
