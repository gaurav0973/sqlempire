import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <h1 className="sr-only">Create your SQL Empire account</h1>
      <Suspense>
        <SignUp />
      </Suspense>
    </div>
  );
}
