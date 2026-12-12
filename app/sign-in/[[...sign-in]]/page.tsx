import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <h1 className="sr-only">Sign in to SQL Empire</h1>
      <Suspense>
        <SignIn />
      </Suspense>
    </div>
  );
}
