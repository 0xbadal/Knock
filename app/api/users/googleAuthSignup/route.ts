import { forward } from "../../proxy";

export function POST(request: Request) {
    return forward(request, "/api/users/googleAuthSignup");
}
