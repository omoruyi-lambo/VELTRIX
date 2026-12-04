import Header from './Header';
import Footer from './Footer';
import AssistantWidget from './AssistantWidget';

/**
 * Shared wrapper for all public (non-auth, non-dashboard) pages.
 * Adds the fixed header offset, footer, and assistant widget.
 */
export default function PublicLayout({ children }) {
  return (
    <>
      <Header />
      <main className="pt-16">{children}</main>
      <Footer />
      <AssistantWidget />
    </>
  );
}
