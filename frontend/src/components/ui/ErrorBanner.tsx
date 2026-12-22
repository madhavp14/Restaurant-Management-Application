import { ErrorState } from "@/components/shared/ServiceStates";

export function ErrorBanner({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return <ErrorState title={title} message={message} onRetry={onRetry} />;
}
