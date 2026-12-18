import {LiveReport} from "../../play/live";
export default async function Results({params}:PageProps<"/results/[sessionId]">) {
  return <LiveReport id={(await params).sessionId}/>;
}
