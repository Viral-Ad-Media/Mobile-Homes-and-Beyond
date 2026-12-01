import { requireUser } from "@/lib/auth";
import UserForm from "../../../_components/UserForm";

export const metadata = { title: "Add New User" };

export default async function NewUser() {
  await requireUser("edit_users");
  return (
    <div className="wrap">
      <h1>Add New User</h1>
      <p>Create a brand new user and add them to this site. Share the password with them; they can change it from their profile or with “Lost your password?”.</p>
      <UserForm mode="new" canSetRole />
    </div>
  );
}
