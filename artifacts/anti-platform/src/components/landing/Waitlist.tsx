import { useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useJoinWaitlist, ApiError } from "@workspace/api-client-react";
import { track } from "@/lib/analytics";
import type { ErrorResponse } from "@workspace/api-client-react";
import { JoinWaitlistBody } from "@workspace/api-zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2 } from "lucide-react";

type FormValues = z.infer<typeof JoinWaitlistBody>;

export default function Waitlist() {
  const [successData, setSuccessData] = useState<{ position: number } | null>(null);
  
  const form = useForm<FormValues>({
    resolver: zodResolver(JoinWaitlistBody),
    defaultValues: {
      email: "",
    },
  });

  const joinWaitlist = useJoinWaitlist();

  const onSubmit = (data: FormValues) => {
    joinWaitlist.mutate(
      { data },
      {
        onSuccess: (res) => {
          if (res.success) {
            // Conversion event — only recorded if the user has opted in to
            // analytics. `position` lets us see waitlist growth bands without
            // ever touching the email address.
            track("waitlist_joined", { position: res.position });
            setSuccessData({ position: res.position });
          } else {
            form.setError("root", { message: res.message || "Failed to join waitlist." });
          }
        },
        onError: (err: unknown) => {
          let message = "An unexpected error occurred. Please try again.";
          if (err instanceof ApiError) {
            const data = err.data as ErrorResponse | null;
            message = data?.error ?? err.message;
          } else if (err instanceof Error) {
            message = err.message;
          }
          form.setError("root", { message });
        }
      }
    );
  };

  return (
    <section id="waitlist" className="py-32 md:py-48 bg-background border-t border-border">
      <div className="container mx-auto px-6">
        <div className="max-w-2xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <h2 className="text-4xl md:text-6xl font-serif tracking-tight mb-6">
              Declare <span className="text-primary italic">Independence.</span>
            </h2>
            <p className="text-xl text-muted-foreground font-light mb-12">
              The Anti-Platform is currently in limited beta. Join the waitlist to secure your place in the new economy.
            </p>

            {successData ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-card border border-primary p-8 flex flex-col items-center"
              >
                <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-6">
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-2xl font-serif mb-2">You are on the list.</h3>
                <p className="text-muted-foreground mb-6">
                  Your cryptographic identity is pending generation.
                </p>
                <div className="text-sm font-mono bg-background px-6 py-3 border border-border">
                  <span className="text-muted-foreground">Position: </span>
                  <span className="text-primary font-bold">#{successData.position.toLocaleString()}</span>
                </div>
              </motion.div>
            ) : (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormControl>
                          <Input 
                            placeholder="Enter your email address" 
                            className="h-14 rounded-none border-border bg-card px-6 text-base focus-visible:ring-primary"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage className="text-left" />
                      </FormItem>
                    )}
                  />
                  <Button 
                    type="submit" 
                    disabled={joinWaitlist.isPending}
                    className="h-14 rounded-none px-8 text-base bg-foreground text-background hover:bg-primary hover:text-primary-foreground transition-colors"
                  >
                    {joinWaitlist.isPending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Securing...</>
                    ) : (
                      "Join Waitlist"
                    )}
                  </Button>
                </form>
                {form.formState.errors.root && (
                  <p className="text-destructive text-sm mt-4">{form.formState.errors.root.message}</p>
                )}
              </Form>
            )}
            
            <p className="text-xs text-muted-foreground mt-8 font-mono">
              By joining, you agree to our <a href="#" className="underline hover:text-foreground">Manifesto</a>. We will never sell your data. That's the entire point.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}