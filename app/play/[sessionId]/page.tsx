import {LiveDesk} from "../live";
export default async function Play({params}:PageProps<"/play/[sessionId]">) {
  return <LiveDesk id={(await params).sessionId}/>;
}
