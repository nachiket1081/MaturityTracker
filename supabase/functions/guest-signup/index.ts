import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { email, password } = await req.json();
    if (!email || !password) {
      return new Response(JSON.stringify({ error: "email and password are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use service role to bypass RLS and admin endpoints.
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // 1. Try to sign in first (account may already exist from a previous session).
    const { data: signInData, error: signInError } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });
    if (!signInError && signInData.session) {
      return new Response(
        JSON.stringify({
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
          expires_in: signInData.session.expires_in,
          user: { id: signInData.user.id, email: signInData.user.email },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Create the user via the admin API. This bypasses the email-send rate limit
    //    (no confirmation email is sent) and lets us set email_confirm=true directly.
    const { data: createData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Guest", provider: "guest" },
    });
    if (createError) {
      // If the user already exists, fall back to admin list + update + sign in.
      if (!createError.message.toLowerCase().includes("already been registered") &&
          !createError.message.toLowerCase().includes("already exists")) {
        return new Response(
          JSON.stringify({ error: "Could not create guest account: " + createError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else if (createData.user) {
      // User created and confirmed. Sign in to get a session.
      const { data: finalSignIn, error: finalSignInError } = await supabaseAdmin.auth.signInWithPassword({
        email,
        password,
      });
      if (finalSignInError || !finalSignIn?.session) {
        return new Response(
          JSON.stringify({ error: "Created guest account but sign-in failed: " + (finalSignInError?.message ?? "no session") }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          access_token: finalSignIn.session.access_token,
          refresh_token: finalSignIn.session.refresh_token,
          expires_in: finalSignIn.session.expires_in,
          user: { id: finalSignIn.user.id, email: finalSignIn.user.email },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Fallback: user already exists. Look them up, confirm if needed, and sign in.
    const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    if (listError) {
      return new Response(
        JSON.stringify({ error: "Could not look up guest account: " + listError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const found = listData.users.find((u) => u.email === email);
    if (!found) {
      return new Response(
        JSON.stringify({ error: "Guest account not found." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!found.email_confirmed_at) {
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(found.id, {
        email_confirm: true,
      });
      if (updateError) {
        return new Response(
          JSON.stringify({ error: "Could not confirm guest account: " + updateError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }
    const { data: finalSignIn, error: finalSignInError } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });
    if (finalSignInError || !finalSignIn?.session) {
      return new Response(
        JSON.stringify({ error: "Sign-in failed: " + (finalSignInError?.message ?? "no session") }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        access_token: finalSignIn.session.access_token,
        refresh_token: finalSignIn.session.refresh_token,
        expires_in: finalSignIn.session.expires_in,
        user: { id: finalSignIn.user.id, email: finalSignIn.user.email },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message ?? "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
