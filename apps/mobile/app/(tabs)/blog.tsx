import { Pressable, Text } from "react-native";
import { useRouter } from "expo-router";
import { newestFirst, postsFor } from "@bhavano/types/usBlogPosts";
import { useAppTheme } from "../../src/theme/ThemeContext";
import { useTabHeader } from "../../src/components/home/useTabHeader";
import { P, StaticPageLayout } from "../../src/components/home/StaticPageLayout";
import { BlogCover } from "../../src/components/home/BlogCover";
import { useMarket } from "../../src/lib/market";

// Mirrors apps/web/src/app/blog/page.tsx. The posts themselves are shared, in @bhavano/types; each market has its own.
export default function BlogIndexScreen() {
  const market = useMarket();
  const { colors } = useAppTheme();
  const router = useRouter();
  const tab = useTabHeader("blog");
  return (
    <StaticPageLayout title="Blog" header={tab.header} onScroll={tab.onScroll} overlay={tab.overlay}>
      <P>
        {market.id === "us"
          ? "Plain guides to renting, buying and listing a home, from the Bhavano team."
          : "Plain-language guides to renting, buying and moving, from the Bhavano team."}
      </P>
      {newestFirst(postsFor(market.id)).map((post) => (
        <Pressable
          key={post.slug}
          onPress={() => router.push({ pathname: "/blog/[slug]", params: { slug: post.slug } })}
          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, gap: 8, backgroundColor: colors.surface }}
        >
          <BlogCover post={post} decorative />
          <Text style={{ fontSize: 12, fontWeight: "700", color: colors.green }}>
            {post.format} · {post.readingMinutes} min read
          </Text>
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{post.title}</Text>
          <Text style={{ fontSize: 13.5, lineHeight: 20, color: colors.textSoft }}>{post.description}</Text>
        </Pressable>
      ))}
    </StaticPageLayout>
  );
}
