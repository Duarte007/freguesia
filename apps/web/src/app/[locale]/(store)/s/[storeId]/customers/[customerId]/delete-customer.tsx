"use client";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteCustomerAction } from "../../actions";

export function DeleteCustomer({ storeId, customerId, name }: { storeId: string; customerId: string; name: string }) {
  const t = useTranslations("customers");
  const [pending, start] = useTransition();
  return (
    <Button
      variant="danger"
      disabled={pending}
      onClick={() => {
        if (window.confirm(t("removeConfirm", { name })))
          start(() => deleteCustomerAction(storeId, customerId));
      }}
    >
      {t("remove")}
    </Button>
  );
}
