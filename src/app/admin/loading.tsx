import StorefrontLoading from '@/components/storefront-loading';

export default function AdminLoading() {
  return <div className="admin-layout">
    <aside className="admin-sidebar" aria-hidden="true" />
    <div className="admin-main">
      <StorefrontLoading message="Opening the admin portal…" />
    </div>
  </div>;
}
