import { redirect } from "next/navigation";

export default function ArchivedClassRedirect() {
  redirect("/tutor/classes?status=archived");
}
