import { signInWithGoogleAction, signInWithMicrosoftAction } from "@/services/actions/auth";
import { Button } from "@/components/ui/Button";
import { WebOnly } from "@/components/feature/WebOnly";

export function OAuthButtons({
  googleEnabled,
  microsoftEnabled,
}: {
  googleEnabled: boolean;
  microsoftEnabled: boolean;
}) {
  if (!googleEnabled && !microsoftEnabled) return null;

  return (
    <WebOnly>
      <div className="mt-6 flex flex-col gap-2 border-t border-border pt-4">
        <p className="text-center text-xs text-secondary">Or continue with</p>
        {googleEnabled && (
          <form action={signInWithGoogleAction}>
            <Button type="submit" variant="secondary" className="w-full">
              Continue with Google
            </Button>
          </form>
        )}
        {microsoftEnabled && (
          <form action={signInWithMicrosoftAction}>
            <Button type="submit" variant="secondary" className="w-full">
              Continue with Microsoft
            </Button>
          </form>
        )}
      </div>
    </WebOnly>
  );
}
