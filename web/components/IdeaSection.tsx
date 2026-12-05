import { IdeaLab } from "./IdeaLab";
import { Band } from "./ui/Band";

export function IdeaSection() {
  return (
    <Band
      id="idea"
      title="Try your own idea"
      note="Write a strategy the way you'd explain it to a friend. Claude turns it into rules. Darwin breeds it for six generations on the first 60% of the year, picks the child that holds up on the next 20%, then tests it on the last 20%, next to simply holding the coins."
    >
      <IdeaLab />
    </Band>
  );
}
