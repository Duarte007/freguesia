-- The owner must see their store right after creating it.
-- PostgREST inserts with "insert ... returning", and the returned row is checked against the SELECT policy.
-- The owner membership is added by an AFTER INSERT trigger, which has not run yet at that point,
-- so is_store_member(id) was false and creating a store from the app failed with 42501.
alter policy stores_select on public.stores
  using (
    owner_user_id = private.current_user_id()
    or private.is_store_member(id)
    or private.is_super_admin()
    or (private.is_store_customer(id) and deleted_at is null)
    or (visibility = 'public' and status = 'active' and deleted_at is null)
  );
