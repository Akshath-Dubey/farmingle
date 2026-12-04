import { getFarm } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { ProfileForm } from "./ProfileForm";

export const metadata = { title: "Farm profile" };

export default async function FarmProfilePage() {
  const user = (await getSession())!;
  const farm = await getFarm(user.id);
  return (
    <div className="container-page py-10">
      <h1 className="heading">Farm profile</h1>
      <p className="mt-1 text-stone-500">This is what buyers see on your public farm page.</p>
      <ProfileForm
        initial={{
          farmName: farm?.farm_name ?? "",
          location: farm?.location ?? "",
          bio: farm?.bio ?? "",
          phone: farm?.phone ?? "",
        }}
      />
    </div>
  );
}
