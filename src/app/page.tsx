import { StartFlow } from "@/components/start/StartFlow";
import { fta } from "@/lib/data";

export default function Home() {
  return <StartFlow countries={fta.countries} />;
}
