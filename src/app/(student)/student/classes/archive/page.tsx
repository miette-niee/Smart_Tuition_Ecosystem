import { redirect } from "next/navigation";

export default function ArchivedClassesRedirect() {
  redirect("/student/classes?status=archived");
}
