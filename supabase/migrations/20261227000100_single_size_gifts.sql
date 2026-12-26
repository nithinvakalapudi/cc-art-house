alter table public.products drop constraint product_personalization_sizes_count;
alter table public.products add constraint product_personalization_sizes_count
  check (cardinality(personalization_sizes) in (0, 1, 4));
