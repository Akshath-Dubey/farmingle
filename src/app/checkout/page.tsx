import { get, getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { CheckoutForm } from "./CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = (await getSession())!; // middleware guarantees a consumer session
  const row = await get<{ phone: string | null; address: string | null }>(
    await getDb(),
    `SELECT u.phone, (SELECT address FROM orders WHERE consumer_id = u.id ORDER BY id DESC LIMIT 1) AS address
     FROM users u WHERE u.id = $1`,
    user.id,
  );
  return (
    <div className="container-page py-10">
      <h1 className="heading">Checkout</h1>
      <CheckoutForm defaultPhone={row?.phone ?? ""} defaultAddress={row?.address ?? ""} />
    </div>
  );
}
