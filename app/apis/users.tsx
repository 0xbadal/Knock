const url = "https://example.com/api/data";

interface Userdata {
    username?: string;
    email: string;
    password: string;
    confirm_password: string;
}

export interface UserInfo {
    username: string,
    email: string,
    avatar: string
}

export async function user_signup(data: Userdata): Promise<Userdata> {
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json() as Promise<Userdata>;
    } catch (error) {
        console.error('Signup failed:', error);
        throw error;
    }
}

export async function user_login(data: Userdata): Promise<Userdata> {
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json() as Promise<Userdata>;
    } catch (error) {
        console.error('Login failed:', error);
        throw error;
    }
}

export async function get_userdata(): Promise<UserInfo> {
    try {
        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json"
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json() as Promise<UserInfo>;
    } catch (error) {
        console.error('Get user data request failed:', error);
        throw error;
    }
}

export async function user_logout() {
    try {
        const response = await fetch(url, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json"
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json();
    } catch (error) {
        console.error('Delete failed:', error);
        throw error;
    }
}