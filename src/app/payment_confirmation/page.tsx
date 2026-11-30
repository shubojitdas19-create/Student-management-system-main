import { redirect } from "next/navigation";

export default function LegacyPaymentConfirmationRoute() {
  redirect("/login");
}
