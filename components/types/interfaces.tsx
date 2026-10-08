
export interface MessageStructure {
  username: string;
  email: string;
  To: string;
  date: Date;
  active: boolean;
  message: string[];
}

export interface User {
    username: string;
    date: Date;
    status: boolean;
    avatar?: string;
}

export interface MessageContext {
    id: string;
    from: User;
    to: User;
    message: string;
}

export interface Userdata {
    username?: string;
    email: string;
    password: string;
    confirm_password?: string;
}

export interface UserInfo {
    username: string,
    room: string,
    email: string,
    avatar: string,
    messages: []
}

export interface NavUserProps {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
  inviteLink: string | null;
}
