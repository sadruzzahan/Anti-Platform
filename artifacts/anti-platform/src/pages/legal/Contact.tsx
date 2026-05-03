import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";

import LegalPage from "@/components/legal/LegalPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const contactSchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  email: z.string().email("Enter a valid email"),
  topic: z.enum(["general", "privacy", "security", "press", "partnership"]),
  message: z.string().min(20, "At least 20 characters please").max(4000),
});

type ContactValues = z.infer<typeof contactSchema>;

const TOPIC_TO_INBOX: Record<ContactValues["topic"], string> = {
  general: "hello@anti-platform.dev",
  privacy: "privacy@anti-platform.dev",
  security: "security@anti-platform.dev",
  press: "press@anti-platform.dev",
  partnership: "partners@anti-platform.dev",
};

export default function ContactPage() {
  const [submitted, setSubmitted] = useState<{ inbox: string } | null>(null);

  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      topic: "general",
      message: "",
    },
  });

  /**
   * No backend contact endpoint exists yet — that's deliberate. Until the
   * transactional email infrastructure (Task #13) lands, we open the user's
   * mail client with a pre-filled message addressed to the right inbox.
   * This is honest about capability rather than queuing messages we have no
   * way to deliver.
   */
  const onSubmit = (values: ContactValues) => {
    const inbox = TOPIC_TO_INBOX[values.topic];
    const subject = encodeURIComponent(`[${values.topic}] from ${values.name}`);
    const body = encodeURIComponent(
      `${values.message}\n\n— ${values.name} <${values.email}>`,
    );
    window.location.href = `mailto:${inbox}?subject=${subject}&body=${body}`;
    setSubmitted({ inbox });
  };

  return (
    <LegalPage
      title="Contact"
      description="Privacy questions, security reports, partnership enquiries — here's how to reach the right person."
      path="/contact"
      effective="2026-05-01"
    >
      <h2>Direct email</h2>
      <ul>
        <li>General: <a href="mailto:hello@anti-platform.dev">hello@anti-platform.dev</a></li>
        <li>Privacy & data requests: <a href="mailto:privacy@anti-platform.dev">privacy@anti-platform.dev</a></li>
        <li>Security reports: <a href="mailto:security@anti-platform.dev">security@anti-platform.dev</a></li>
        <li>Press: <a href="mailto:press@anti-platform.dev">press@anti-platform.dev</a></li>
        <li>Partnerships: <a href="mailto:partners@anti-platform.dev">partners@anti-platform.dev</a></li>
      </ul>

      <h2>Or use this form</h2>
      <p>
        It opens your mail client with the right inbox and a pre-filled
        draft — no third-party form processor, no queueing on our side.
      </p>

      {submitted ? (
        <div className="not-prose mt-6 p-6 border border-primary bg-primary/5 rounded-none">
          <p className="font-mono text-xs uppercase tracking-widest text-primary mb-2">
            Mail draft opened
          </p>
          <p className="text-foreground">
            We've opened your mail client addressed to{" "}
            <strong>{submitted.inbox}</strong>. If nothing happened,
            email us directly using the address above.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4 rounded-none"
            onClick={() => setSubmitted(null)}
          >
            Send another
          </Button>
        </div>
      ) : (
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="not-prose mt-6 space-y-5"
            noValidate
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="name"
                      placeholder="Ada Lovelace"
                      className="rounded-none"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your email</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      autoComplete="email"
                      placeholder="ada@example.com"
                      className="rounded-none"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="topic"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Topic</FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className="w-full h-10 px-3 bg-background border border-border rounded-none text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="general">General question</option>
                      <option value="privacy">Privacy / data request</option>
                      <option value="security">Security report</option>
                      <option value="press">Press</option>
                      <option value="partnership">Partnership</option>
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Message</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={6}
                      placeholder="Tell us what's on your mind…"
                      className="rounded-none"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              className="rounded-none bg-foreground text-background hover:bg-primary hover:text-primary-foreground"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              Compose email
            </Button>
          </form>
        </Form>
      )}
    </LegalPage>
  );
}
