import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "react-email";

interface PasswordResetEmailProps {
  name: string;
  resetUrl: string;
  expiresIn: string;
  requestedAt: Date;
  device?: string;
  logoSrc?: string;
}

const small = { fontSize: "14px", lineHeight: "22px", margin: 0 };
const requestTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export default function PasswordResetEmail({
  name,
  resetUrl,
  expiresIn,
  requestedAt,
  device,
  logoSrc,
}: PasswordResetEmailProps) {
  const username = name.trim();
  const personalized = username && !/^user_[a-f0-9]{20}$/i.test(username);
  return (
    <Html lang="en">
      <Head />
      <Preview>
        Your one-time Knock password reset link expires in {expiresIn}.
      </Preview>
      <Body
        style={{
          margin: 0,
          backgroundColor: "#e9ebef",
          fontFamily: "Arial, Helvetica, sans-serif",
          color: "#22242c",
        }}
      >
        <Section style={{ padding: "28px 14px 40px" }}>
          <Container style={{ maxWidth: "480px" }}>
            <Text
              style={{
                margin: "0 0 20px",
                textAlign: "center",
                fontSize: "18px",
                lineHeight: "32px",
                fontWeight: 700,
              }}
            >
              {logoSrc && (
                <Img
                  src={logoSrc}
                  alt=""
                  width="32"
                  height="32"
                  style={{
                    display: "inline-block",
                    verticalAlign: "middle",
                    borderRadius: "50%",
                    marginRight: "8px",
                  }}
                />
              )}
              <span style={{ verticalAlign: "middle" }}>Knock</span>
            </Text>
            <Section
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "14px",
                padding: "32px 6.67%",
                textAlign: "left",
                tableLayout: "fixed",
              }}
            >
              <Heading
                as="h1"
                style={{
                  margin: "0 0 14px",
                  fontSize: "26px",
                  lineHeight: "32px",
                  letterSpacing: "-0.4px",
                }}
              >
                Reset your password
              </Heading>
              {personalized && (
                <Text
                  style={{
                    margin: "0 0 8px",
                    fontSize: "16px",
                    lineHeight: "24px",
                    wordBreak: "break-word",
                  }}
                >
                  Hi {username},
                </Text>
              )}
              <Text
                style={{
                  margin: "0 0 26px",
                  fontSize: "16px",
                  lineHeight: "26px",
                  color: "#42485a",
                }}
              >
                We received a request to reset the password for your Knock
                account. This link expires in {expiresIn} and works only once.
              </Text>
              <Button
                href={resetUrl}
                style={{
                  backgroundColor: "#5848e5",
                  color: "#ffffff",
                  borderRadius: "8px",
                  padding: "15px 28px",
                  fontSize: "16px",
                  fontWeight: 700,
                }}
              >
                Reset password
              </Button>
              <Text
                style={{ ...small, color: "#42485a", margin: "26px 0 4px" }}
              >
                Button not working? Paste this link into your browser.
              </Text>
              <Link
                href={resetUrl}
                style={{
                  ...small,
                  color: "#164fcc",
                  wordBreak: "break-all",
                  overflowWrap: "anywhere",
                  textDecoration: "none",
                }}
              >
                {resetUrl}
              </Link>
              <Hr style={{ margin: "26px 0 18px", borderColor: "#dfe2e9" }} />
              <Text style={{ ...small, color: "#606677" }}>
                Requested on {requestTime.format(requestedAt)} IST
                {device ? ` from ${device}` : ""}.
                <br />
                Didn’t request this? Ignore this email. Your password won’t
                change.
              </Text>
            </Section>
          </Container>
        </Section>
      </Body>
    </Html>
  );
}
