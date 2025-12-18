'use client';

import { useRef, useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Sidebar from "@/components/sidebar";
import { useSearchParams } from "next/navigation";
import { Menu } from 'lucide-react';

interface Message {
    human: string;
    AI?: string;
}

export default function ChatRoom() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [humanInput, setHumanInput] = useState("");
    const aiMessageRef = useRef("");
    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const [isTyping, setIsTyping] = useState(false);
    const eventSourceRef = useRef<EventSource | null>(null);

    const searchParams = useSearchParams();
    const [topic, setTopic] = useState("general");
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        const urlTopic = searchParams.get("topic");
        const savedTopic = localStorage.getItem("chat_topic");

        if (urlTopic) {
            setTopic(urlTopic);
            localStorage.setItem("chat_topic", urlTopic);
        } else if (savedTopic) {
            setTopic(savedTopic);
        }
    }, [searchParams]);

    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, []);

    useEffect(() => {
        scrollToBottom();
    }, [messages, scrollToBottom]);

    useEffect(() => {
        return () => {
            if (eventSourceRef.current) {
                eventSourceRef.current.close();
            }
        };
    }, []);

    const handleSubmit = useCallback(() => {
        const currentTopic = localStorage.getItem("chat_topic") || topic;
        const trimmedInput = humanInput.trim();
        
        if (!trimmedInput) {
            return;
        }

        setMessages((prev) => [...prev, { human: trimmedInput }]);
        setHumanInput("");
        aiMessageRef.current = "";
        handleEventQuery(trimmedInput, currentTopic);
    }, [humanInput, topic, handleEventQuery]);

    const handleEventQuery = useCallback((input: string, currentTopic: string) => {
        if (eventSourceRef.current) {
            eventSourceRef.current.close();
        }

        setIsTyping(true);
        const source = new EventSource(
            `/api/rag?human=${encodeURIComponent(input)}&topic=${encodeURIComponent(currentTopic)}`
        );
        eventSourceRef.current = source;

        source.onmessage = (event) => {
            const data = event.data;

            if (data === "[DONE]") {
                setIsTyping(false);
                source.close();
                eventSourceRef.current = null;
                return;
            }

            try {
                const chunk = JSON.parse(data);

                if (chunk.error) {
                    console.error("API error:", chunk.error);
                    setIsTyping(false);
                    source.close();
                    eventSourceRef.current = null;
                    return;
                }

                if (chunk.token) {
                    aiMessageRef.current += chunk.token;
                    setMessages((prev) => {
                        const newMessages = [...prev];
                        const lastMessage = newMessages[newMessages.length - 1];
                        if (lastMessage) {
                            lastMessage.AI = aiMessageRef.current;
                        }
                        return newMessages;
                    });
                }
            } catch (error) {
                console.error("Failed to parse message:", error);
            }
        };

        source.onerror = () => {
            setIsTyping(false);
            source.close();
            eventSourceRef.current = null;
        };
    }, []);

    const handleQuestionClick = useCallback((question: string) => {
        const currentTopic = localStorage.getItem("chat_topic") || topic;
        setMessages((prev) => [...prev, { human: question }]);
        setHumanInput("");
        aiMessageRef.current = "";
        handleEventQuery(question, currentTopic);
    }, [topic, handleEventQuery]);


    return (
        <main className="w-full flex justify-center h-full">
            <div className="md:w-1/3 lg:1/5 h-full">
                <Sidebar topic={topic} onSelectQuestion={handleQuestionClick} isOpen={isOpen}  onClose={() => setIsOpen(false)}/>
            </div>
            <div className="md:w-2/3 lg:w-4/5 h-full grid grid-rows-[20px_minmax(0,1fr)_auto] p-4">
                <div className="flex justify-between items-center">
                    <div className="">
                        <button
                            className="md:hidden py-2 px-3 bg-cyan-500 text-white rounded shadow"
                            onClick={() => setIsOpen(true)}
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                    </div>
                    <h1 className="text-cyan-700 ">Gemini Flash 2.5</h1>
                </div>
                <div className="bg-gradient-to-b from-slate-900 via-gray-800 to-slate-900 mt-4 mb-2 no-scrollbar overflow-y-scroll p-3 md:p-5 rounded-xl shadow-inner">
                    {
                        messages.length == 0 && (

                            <div className="flex items-center justify-center h-full">
                                <div className="text-center">
                                    <Image
                                        className="mx-auto"
                                        src="/bot.png"
                                        alt="Chat bot"
                                        width={50}
                                        height={50}
                                        priority
                                    />
                                    <p className="text-slate-600 mt-2">Hello!</p>
                                    <p className="text-slate-600">What would you like to know for today?</p>
                                </div>
                            </div>
                        )
                    }

                    {messages.map((message, index) => (
                        <div key={index} className="flex flex-col gap-2 mb-2">
                            <div className="flex justify-end">
                                <p className="human-message text-sm px-4 py-2 max-w-[80%] bg-gray-800 text-gray-100 inline-block rounded-l-2xl rounded-tr-2xl shadow-md animate-fadeIn">
                                    {message.human}
                                </p>
                            </div>
                            {message.AI && (
                                <div className="flex justify-start">
                                    <p className="ai-message text-sm px-4 py-2 max-w-[80%] bg-cyan-600 text-white inline-block rounded-r-2xl rounded-tl-2xl shadow-md animate-fadeIn">
                                        {message.AI}
                                    </p>
                                </div>
                            )}
                        </div>
                    ))}

                    {isTyping && (
                        <div className="flex items-center gap-2 my-2">
                            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce delay-150"></div>
                            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce delay-300"></div>
                        </div>
                    )}


                    <div ref={messagesEndRef}></div>
                </div>
                <div className="input-box mt-3">

                    <textarea
                        id="chat-input"
                        placeholder="Type your question..."
                        value={humanInput}
                        onChange={(e) => setHumanInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmit();
                            }
                        }}
                        className="w-full p-3 bg-gray-900 text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-200"
                        rows={3}
                        disabled={isTyping}
                    />
                </div>
            </div>
        </main >
    )
}