import Workspace from "@/components/workspace";
import { isManaged } from "@/lib/server/auth";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Workspace managed={isManaged()} />;
}
